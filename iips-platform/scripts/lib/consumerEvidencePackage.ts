/**
 * Builds a review-only Consumer evidence package. This is NOT a gate-freeze writer.
 * The source archive is re-read at assembly time, and no submitted statement can certify
 * auditor independence, admissibility or a genuine NA. No files or gate state are written.
 */
import {buildConsumerFreezeCandidate, type SnapshotRecord} from './consumerFreezeCandidate';
import {checkConsumerAuditTranscripts, type Transcript} from './consumerAuditAdapter';
import {consumerDigestOf} from './consumerCanonical';

type Snapshot=ReturnType<typeof buildConsumerFreezeCandidate>;
export function assembleConsumerEvidencePackage(input:{archiveRoot:string;snapshot:Snapshot;expectedCandidateDigest:string;transcripts:readonly Transcript[]}) {
 const {snapshot,expectedCandidateDigest,transcripts}=input;
 // Validate claimed digest and sample even before re-opening source documents.
 const checked=checkConsumerAuditTranscripts({snapshot,expectedCandidateDigest,transcripts});
 // Rebuild from current bytes and current scoring/calibration; avoid trusting a previously
 // serialized 'verified source' count or an untrusted caller's assertion about source bytes.
 const records:SnapshotRecord[]=snapshot.records.map(({score: _score,...r})=>r);
 const rebuilt=buildConsumerFreezeCandidate({archiveRoot:input.archiveRoot,records,
  ...(snapshot.schema==='consumer-freeze-candidate/2'||snapshot.schema==='consumer-freeze-candidate/3'?{samplePolicy:snapshot.samplePolicy}:{})});
 if(rebuilt.candidateDigest!==expectedCandidateDigest)throw Error('Current sources, calibration or rebuilt snapshot differ from pinned candidate');
 const missing=checked.results.filter(r=>r.status==='MISSING').length;
 const review=checked.results.filter(r=>r.status==='REVIEW_REQUIRED').length;
 const mechanical=checked.results.filter(r=>r.status==='MECHANICALLY_CONSISTENT').length;
 const packageBody={schema:'consumer-evidence-review-package/1' as const,status:'NOT_A_GATE_FREEZE' as const,
  candidateDigest:expectedCandidateDigest,sourceFilesRechecked:rebuilt.verifiedSourceFiles,
  population:rebuilt.observationCount,sample:rebuilt.sample,samplePercent:checked.samplePercent,
  transcriptCheck:checked,transcriptCounts:{missing,review,mechanical},
  auditPassed:false as const,independentRecordsAudited:null,estimatedObservationsVerified:null,
  genuineNaVerified:false as const,frozen:false as const,gateCounted:false as const,canFreeze:false as const,
  blockers:[
   'Mechanical consistency is not an independently adjudicated record audit; audit coverage and agreement remain unverified.',
   'Source interpretation, timeliness, scope, issuer classification and actual independence remain unverified.',
   'No-estimate evidence must cover the selected dataset, not only the sampled transcripts.',
   'The plan calls for a genuine NA, while the Consumer sector executor does not enforce that rule; reconcile this difference without inferring NA from scoring output.',
   'Consumer gate-freeze integration and authorized evidence acceptance are not implemented in this review package.'
  ]};
 return {...packageBody,packageDigest:consumerDigestOf(packageBody)};
}
