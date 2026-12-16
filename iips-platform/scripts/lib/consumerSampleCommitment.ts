/**
 * Persist and revalidate a source-bound Consumer sample commitment.
 * This is NOT an admitted dataset, audit pass, gate freeze, or verification-state writer.
 */
import {createHash} from 'node:crypto';
import {closeSync,openSync,readFileSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {buildConsumerFreezeCandidate,type SnapshotRecord} from './consumerFreezeCandidate';
import {consumerDigestOf} from './consumerCanonical';

type Snapshot=ReturnType<typeof buildConsumerFreezeCandidate>;
function rebuild(snapshot:Snapshot,archiveRoot:string,expectedCandidateDigest:string){
 if(!/^[a-f0-9]{64}$/.test(expectedCandidateDigest)||snapshot.candidateDigest!==expectedCandidateDigest)throw Error('Unexpected candidate digest');
 const {candidateDigest,...body}=snapshot;
 if(consumerDigestOf(body)!==candidateDigest)throw Error('Candidate digest mismatch');
 const records:SnapshotRecord[]=snapshot.records.map(({score:_score,...record})=>record);
 const rebuilt=buildConsumerFreezeCandidate({archiveRoot,records,
  ...(snapshot.schema==='consumer-freeze-candidate/2'||snapshot.schema==='consumer-freeze-candidate/3'?{samplePolicy:snapshot.samplePolicy}:{})});
 if(rebuilt.candidateDigest!==candidateDigest)throw Error('Source bytes, candidate, scoring or calibration mismatch');
 return rebuilt;
}
export function buildConsumerSampleCommitment(input:{archiveRoot:string;snapshot:Snapshot;expectedCandidateDigest:string}){
 const snapshot=rebuild(input.snapshot,input.archiveRoot,input.expectedCandidateDigest);
 const body={schema:'consumer-sample-commitment/1' as const,status:'COMMITTED_FOR_REVIEW_NOT_GATE_FREEZE' as const,
  candidateDigest:snapshot.candidateDigest,population:snapshot.observationCount,sample:snapshot.sample,
  snapshot,auditCompleted:false as const,admitted:false as const,gateCounted:false as const,frozenForGate:false as const,
  limitations:['Source bytes and citations were checked for identity, not source meaning or time eligibility.',
   'This is a reproducible sample commitment, not evidence of an independent audit, zero estimates or a gate freeze.',
   'This file does not prove creation time, prior blindness, or absence of earlier exploratory reviews.']};
 return {...body,commitmentDigest:consumerDigestOf(body)};
}
type Commitment=ReturnType<typeof buildConsumerSampleCommitment>;
/** Creates one content-addressed file exclusively; never writes or modifies gate/state files. */
export function writeConsumerSampleCommitment(input:{archiveRoot:string;outputDirectory:string;snapshot:Snapshot;expectedCandidateDigest:string}){
 const commitment=buildConsumerSampleCommitment(input);
 const fileName=`consumer-sample-commitment-${commitment.commitmentDigest}.json`;
 const path=join(input.outputDirectory,fileName);let fd:number|undefined;
 try{
  fd=openSync(path,'wx',0o600);writeFileSync(fd,JSON.stringify(commitment,null,2)+'\n','utf8');closeSync(fd);fd=undefined;
 }catch(e){if(fd!==undefined){closeSync(fd);try{unlinkSync(path)}catch{/* Preserve original error. */}}throw e;}
 return {path,commitmentDigest:commitment.commitmentDigest,candidateDigest:commitment.candidateDigest,gateCounted:false as const};
}
/** Requires an externally retained commitment digest and re-reads all cited source bytes. */
export function verifyConsumerSampleCommitment(input:{archiveRoot:string;path:string;expectedCommitmentDigest:string;expectedCandidateDigest:string}){
 if(!/^[a-f0-9]{64}$/.test(input.expectedCommitmentDigest))throw Error('Invalid expected commitment digest');
 const bytes=readFileSync(input.path),commitment=JSON.parse(bytes.toString('utf8')) as Commitment;
 const {commitmentDigest,...body}=commitment;
 if(commitmentDigest!==input.expectedCommitmentDigest||consumerDigestOf(body)!==commitmentDigest)throw Error('Commitment digest mismatch');
 const rebuilt=buildConsumerSampleCommitment({archiveRoot:input.archiveRoot,snapshot:commitment.snapshot,expectedCandidateDigest:input.expectedCandidateDigest});
 if(rebuilt.commitmentDigest!==commitmentDigest)throw Error('Commitment contents or current sources differ');
 return {schema:'consumer-sample-commitment-verification/1' as const,commitmentDigest,candidateDigest:rebuilt.candidateDigest,
  fileSha256:createHash('sha256').update(bytes).digest('hex'),population:rebuilt.population,sample:rebuilt.sample,
  status:'COMMITMENT_VERIFIED_AUDIT_NOT_PERFORMED' as const,auditCompleted:false as const,admitted:false as const,gateCounted:false as const};
}
