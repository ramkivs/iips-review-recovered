/**
 * Read-only exact-input decision design aid. This does not make or register a decision,
 * assert publication or source rights, discover a consumer, or install anything.
 */
import {datasetContentDigest} from '../execution';
import {sourceRightsOf} from '../fundamentals/manifest';
import type {ReadResult} from './writer';
import {bankingV3DeltaInput} from './bankingV3DeltaAuthorization';
import {prepareBankingV3Delta,type BankingV3Delta} from './bankingV3Delta';
import {prepareBankingV3Q2Draft} from './bankingV3Q2DraftPreparation';
import {inspectBankingV3CaptureTiming} from './bankingV3DeltaPublication';

/** Derive the exact input scope and both distinct candidate identities; never choose an admission. */
export function inspectBankingV3DecisionProposal(base:ReadResult,deltaPath:string,bytes:Uint8Array,asOf:string,allowMaskedSbiNpa=false) {
 if(typeof allowMaskedSbiNpa!=='boolean')throw new Error('Masked SBI option must be boolean');
 const delta=JSON.parse(Buffer.from(bytes).toString('utf8')) as BankingV3Delta;
 const candidate=prepareBankingV3Delta(base.content,delta);
 if(candidate.baseDatasetVersion!==base.manifest.datasetVersion)throw new Error('Verified base identity changed');
 const draft=prepareBankingV3Q2Draft(base,{schema:'IIPS_BANKING_V3_Q2_SOURCE_REVIEW_V1',periods:delta.periods,evidence:delta.evidence,definitions:delta.definitions},{allowMaskedSbiNpa});
 if(draft.candidateDatasetVersion!==candidate.candidateDatasetVersion)throw new Error('Candidate identity disagreement');
 const input=bankingV3DeltaInput(deltaPath,bytes,delta.periods.map(p=>p.issuerId));
 const previous=base.manifest.inputs ?? [];
 if(previous.some(i=>i.inputDigest===input.inputDigest))throw new Error('Delta input is already recorded');
 const rights=sourceRightsOf(base.manifest),oldReferences=rights.authorizationReferences ?? [];
 return {state:'DECISION_DESIGN_AID_NOT_REGISTERED_OR_AUTHORIZED' as const,
  baseDatasetVersion:candidate.baseDatasetVersion,candidateDatasetVersion:candidate.candidateDatasetVersion,
  baseExecutionDigest:datasetContentDigest(base.content),candidateExecutionDigest:datasetContentDigest(candidate.content),
  deltaInput:{inputDigest:input.inputDigest,files:input.files,issuerIds:input.issuerIds,sectors:input.sectors},
  baseInputDigests:previous.map(i=>i.inputDigest),proposedWholeInputDigests:[...previous.map(i=>i.inputDigest),input.inputDigest],
  baseRightsState:rights.state,baseRecordCount:oldReferences.length,baseInputCount:previous.length,
  baseProvenanceAvailable:rights.state==='OPERATOR_ASSERTED'&&oldReferences.length>0&&previous.length>0,
  maskedSbiNpaPolicy:allowMaskedSbiNpa?'EXPLICIT_OPT_IN_WITHHOLD_IF_MASKED' as const:'STRICT_REQUIRED' as const,
  captureTiming:inspectBankingV3CaptureTiming(delta,asOf),
  limitations:['A design aid is not a decision, admitted source, authorization record, publisher dry run or financial validation.',
   'Computed identities are different canonicalizations; neither is proof of an active consumer pin.',
   'Filing, capture and value claims remain unverified; later captures do not prove earlier possession.',
   'Only a future registered exact-byte decision can admit the input; all existing record and dataset constraints still apply.',
   'No backup, source authentication, consumer discovery, identity update, pin update, scoring, or write was performed.']};
}
