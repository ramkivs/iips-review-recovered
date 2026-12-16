/**
 * Consumer freeze diagnostics. This module never writes a gate or dataset.
 *
 * The source-bound candidate and mechanical transcript checks are prerequisites,
 * not evidence of an independently performed source audit or dataset admission.
 * There is currently no implemented verifier that can establish those facts, so
 * this diagnostic cannot return ready, even for internally consistent claims.
 * It is not a freeze writer and must not be used as a substitute for one.
 */
import {assembleConsumerEvidencePackage} from './consumerEvidencePackage';

type Input=Parameters<typeof assembleConsumerEvidencePackage>[0];
export type ConsumerFreezeBlocker={code:string;detail:string};
/**
 * Re-read the snapshot's source bytes and verify the committed sample and any
 * transcripts before listing blockers. Invalid inputs throw rather than producing
 * an inspection result that could be confused with successful source verification.
 */
export function inspectConsumerFreeze(input:Input){
 const evidence=assembleConsumerEvidencePackage(input);
 const blockers:ConsumerFreezeBlocker[]=[];
 if(evidence.transcriptCounts.missing>0)blockers.push({code:'SAMPLE_TRANSCRIPTS_MISSING',detail:`${evidence.transcriptCounts.missing} proposed sample transcript(s) absent.`});
 if(evidence.transcriptCounts.review>0)blockers.push({code:'TRANSCRIPTS_REQUIRE_REVIEW',detail:`${evidence.transcriptCounts.review} transcript(s) failed mechanical checks.`});
 // These are not inferred from claims, matching scores, local seals, empty
 // corporate-action arrays or the generic gate's zero-default estimate counter.
 blockers.push({code:'INDEPENDENT_SOURCE_AUDIT_NOT_VERIFIED',detail:'Mechanical consistency does not establish independent source re-derivation or 100% audit agreement.'});
 blockers.push({code:'SOURCE_ADMISSION_NOT_VERIFIED',detail:'Source interpretation, time eligibility, record classification and the resilience path require acceptance.'});
 blockers.push({code:'ZERO_ESTIMATES_NOT_VERIFIED',detail:'No-estimate status has not been verified over the entire selected dataset.'});
 blockers.push({code:'CONSUMER_FREEZE_WRITER_NOT_IMPLEMENTED',detail:'The independent audit/admission verifier and gate artifact writer do not yet exist.'});
 return {schema:'consumer-freeze-guard/1' as const,status:'NOT_READY' as const,candidateDigest:evidence.candidateDigest,
  population:evidence.population,proposedSampleSize:evidence.sample.length,sourceFilesRechecked:evidence.sourceFilesRechecked,
  transcriptCounts:evidence.transcriptCounts,independentlyAuditedRecords:null,estimatedObservationsVerified:null,
  auditAgreementPercent:null,blockers,canFreeze:false as const,gateCounted:false as const};
}

